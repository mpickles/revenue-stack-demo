// @vitest-environment node
// Spec: docs/spec-ai-search.md, acceptance check 1.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AI_BOTS, claimedBot } from "@/lib/aiBots";
import { PROBE_HEADER, clearRangesCache, isLoggablePath, logAiCrawl } from "@/lib/aiCrawlLog";
import { ipInRanges, parseRange, rangesFromPublishedFile } from "@/lib/ipRanges";

// Addresses from the blocks reserved for examples (RFC 5737), so no real
// crawler address is in the repo. The fake published list holds one of them.
const IN_RANGE = "203.0.113.77";
const OUT_OF_RANGE = "198.51.100.9";
const PUBLISHED = { creationTime: "2026-12-01T00:00:00Z", prefixes: [{ ipv4Prefix: "203.0.113.0/24" }] };

const GPTBOT_UA = "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.3; +https://openai.com/gptbot";
const PERSON_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";

const ENV = { KV_REST_API_URL: "https://store.test", KV_REST_API_TOKEN: "test-token" };
const NOW = new Date("2026-12-06T15:00:00Z");

type Call = { url: string; init?: RequestInit };
let calls: Call[] = [];
let logged: string[] = [];
let rangesAnswer: () => Response;

const storeCalls = () => calls.filter((call) => call.url.startsWith("https://store.test"));

const request = (userAgent: string, ip: string, pathname = "/pricing", extra: Record<string, string> = {}) => ({
  userAgent,
  headers: new Headers({ "user-agent": userAgent, "x-real-ip": ip, ...extra }),
  origin: "https://site.test",
  pathname,
});

beforeEach(() => {
  calls = [];
  logged = [];
  clearRangesCache();
  rangesAnswer = () => Response.json(PUBLISHED);
  for (const level of ["log", "info", "warn", "error", "debug"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
      logged.push(args.map(String).join(" "));
    });
  }
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, init });
      if (url.startsWith("https://store.test")) return Response.json([{ result: 1 }, { result: 1 }]);
      if (url.startsWith("https://site.test")) return new Response(null, { status: 200 });
      return rangesAnswer();
    }),
  );
});

afterEach(() => {
  // No IP address is ever stored or printed.
  const written = [...logged, ...storeCalls().map((call) => String(call.init?.body))].join("\n");
  expect(written).not.toContain(IN_RANGE);
  expect(written).not.toContain(OUT_OF_RANGE);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the AI crawl log", () => {
  it("logs a GPTBot request from a published OpenAI range once, with day, bot, purpose and page", async () => {
    const row = await logAiCrawl(request(GPTBOT_UA, IN_RANGE), ENV, NOW);

    expect(row).toEqual({
      day: "2026-12-06",
      bot: "GPTBot",
      company: "OpenAI",
      purpose: "training",
      verdict: "verified",
      status: 200,
      page: "/pricing",
    });
    expect(storeCalls()).toHaveLength(1);
    expect(JSON.parse(String(storeCalls()[0].init?.body))).toEqual([
      ["HINCRBY", "ai_crawl:2026-12-06", '["GPTBot","OpenAI","training","verified",200,"/pricing"]', 1],
      ["SADD", "ai_crawl:days", "2026-12-06"],
    ]);
  });

  it("checks the IP against the list that bot's company publishes", async () => {
    await logAiCrawl(request(GPTBOT_UA, IN_RANGE), ENV, NOW);
    expect(calls[0].url).toBe("https://openai.com/gptbot.json");
  });

  it("logs the same user agent from another IP as unverified, with no page", async () => {
    const row = await logAiCrawl(request(GPTBOT_UA, OUT_OF_RANGE), ENV, NOW);

    expect(row).toMatchObject({ bot: "GPTBot", verdict: "unverified", page: "", status: 0 });
    expect(storeCalls()).toHaveLength(1);
    // The status is only looked up for a verified crawl.
    expect(calls.some((call) => call.url.startsWith("https://site.test"))).toBe(false);
  });

  it("does not log a normal visitor, and does not call anything for one", async () => {
    expect(await logAiCrawl(request(PERSON_UA, IN_RANGE), ENV, NOW)).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("logs as unchecked when the published list cannot be read", async () => {
    rangesAnswer = () => new Response("down", { status: 503 });
    const row = await logAiCrawl(request(GPTBOT_UA, IN_RANGE), ENV, NOW);
    expect(row).toMatchObject({ verdict: "unchecked", page: "" });
  });

  it("reads a published list once, not once per request", async () => {
    await logAiCrawl(request(GPTBOT_UA, IN_RANGE), ENV, NOW);
    await logAiCrawl(request(GPTBOT_UA, IN_RANGE, "/demo"), ENV, NOW);
    expect(calls.filter((call) => call.url === "https://openai.com/gptbot.json")).toHaveLength(1);
  });

  it("keeps yesterday's list when a refresh fails", async () => {
    await logAiCrawl(request(GPTBOT_UA, IN_RANGE), ENV, NOW);
    rangesAnswer = () => new Response("down", { status: 503 });
    const twoDaysOn = new Date(NOW.getTime() + 2 * 24 * 60 * 60 * 1000);
    const row = await logAiCrawl(request(GPTBOT_UA, IN_RANGE), ENV, twoDaysOn);
    expect(row).toMatchObject({ verdict: "verified" });
  });

  it("stores the status code the site gives for that page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        calls.push({ url, init });
        if (url.startsWith("https://site.test")) return new Response(null, { status: 404 });
        if (url.startsWith("https://store.test")) return Response.json([]);
        return Response.json(PUBLISHED);
      }),
    );
    const row = await logAiCrawl(request(GPTBOT_UA, IN_RANGE, "/no-such-page"), ENV, NOW);
    expect(row?.status).toBe(404);
    const probe = calls.find((call) => call.url === "https://site.test/no-such-page");
    expect(probe?.init?.method).toBe("HEAD");
  });

  it("does not log its own status lookup", async () => {
    const row = await logAiCrawl(request(GPTBOT_UA, IN_RANGE, "/pricing", { [PROBE_HEADER]: "1" }), ENV, NOW);
    expect(row).toBeNull();
  });

  it("writes nothing when no store is set up", async () => {
    expect(await logAiCrawl(request(GPTBOT_UA, IN_RANGE), {}, NOW)).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it("returns null, and does not throw, when the store is down", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: string | URL) => {
        if (String(input).startsWith("https://store.test")) throw new TypeError("network");
        if (String(input).startsWith("https://site.test")) return new Response(null, { status: 200 });
        return Response.json(PUBLISHED);
      }),
    );
    expect(await logAiCrawl(request(GPTBOT_UA, IN_RANGE), ENV, NOW)).toBeNull();
  });

  it("skips images, build files and the lead API, and keeps robots.txt and llms.txt", () => {
    expect(isLoggablePath("/_next/static/chunk.js")).toBe(false);
    expect(isLoggablePath("/api/lead")).toBe(false);
    expect(isLoggablePath("/email/header.png")).toBe(false);
    expect(isLoggablePath("/")).toBe(true);
    expect(isLoggablePath("/pricing")).toBe(true);
    expect(isLoggablePath("/robots.txt")).toBe(true);
    expect(isLoggablePath("/llms.txt")).toBe(true);
    expect(isLoggablePath("/sitemap.xml")).toBe(true);
  });
});

describe("the bot list", () => {
  it("holds the thirteen bots in the spec, each with a purpose and a published list", () => {
    expect(AI_BOTS.map((bot) => bot.token).sort()).toEqual(
      [
        "ChatGPT-User",
        "Claude-SearchBot",
        "Claude-User",
        "ClaudeBot",
        "Applebot",
        "GPTBot",
        "Google-Agent",
        "Googlebot",
        "OAI-SearchBot",
        "Perplexity-User",
        "PerplexityBot",
        "bingbot",
        "meta-externalagent",
      ].sort(),
    );
    // Meta publishes no list. Every other bot has one.
    for (const bot of AI_BOTS) {
      if (bot.token === "meta-externalagent") expect(bot.rangesUrl).toBeNull();
      else expect(bot.rangesUrl).toMatch(/^https:\/\//);
    }
  });

  it("groups the bots by the three purposes", () => {
    const purpose = (token: string) => AI_BOTS.find((bot) => bot.token === token)?.purpose;
    expect(["GPTBot", "ClaudeBot"].map(purpose)).toEqual(["training", "training"]);
    expect(["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot"].map(purpose)).toEqual(["search", "search", "search"]);
    // The two search engines whose indexes feed AI answers.
    expect(["Googlebot", "bingbot"].map(purpose)).toEqual(["search", "search"]);
    expect(["ChatGPT-User", "Claude-User", "Perplexity-User"].map(purpose)).toEqual([
      "user_action",
      "user_action",
      "user_action",
    ]);
  });

  it("tells each company's bots apart", () => {
    expect(claimedBot("Mozilla/5.0; compatible; OAI-SearchBot/1.3; +https://openai.com/searchbot")?.token).toBe(
      "OAI-SearchBot",
    );
    expect(claimedBot("Mozilla/5.0 (compatible; Claude-SearchBot/1.0)")?.token).toBe("Claude-SearchBot");
    expect(claimedBot("Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)")?.token).toBe("ClaudeBot");
    expect(claimedBot("Mozilla/5.0 (compatible; Perplexity-User/1.0)")?.token).toBe("Perplexity-User");
    expect(claimedBot("Mozilla/5.0 (compatible; perplexitybot/1.0)")?.token).toBe("PerplexityBot");
  });

  it("matches the two search engine crawlers, and checks each against its own company's list", () => {
    const google = claimedBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)");
    expect(google).toMatchObject({ token: "Googlebot", company: "Google" });
    expect(google?.rangesUrl).toContain("developers.google.com");
    const bing = claimedBot("Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)");
    expect(bing).toMatchObject({ token: "bingbot", company: "Microsoft" });
    expect(bing?.rangesUrl).toContain("bing.com");
  });

  it("tells Google's agent from Googlebot", () => {
    const agent = claimedBot("Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0 Safari/537.36 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)");
    expect(agent).toMatchObject({ token: "Google-Agent", purpose: "user_action" });
    expect(agent?.rangesUrl).toContain("user-triggered-agents.json");
  });

  it("does not match a browser, an unlisted crawler or an empty header", () => {
    expect(claimedBot(PERSON_UA)).toBeNull();
    expect(claimedBot("Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)")).toBeNull();
    expect(claimedBot("")).toBeNull();
    expect(claimedBot(null)).toBeNull();
  });
});

describe("IP ranges", () => {
  const ranges = rangesFromPublishedFile({
    prefixes: [{ ipv4Prefix: "203.0.113.0/24" }, { ipv4Prefix: "198.51.100.7/32" }, { ipv6Prefix: "2001:db8:aa::/48" }],
  });

  it("matches addresses inside a range and rejects the ones just outside", () => {
    expect(ipInRanges("203.0.113.0", ranges)).toBe(true);
    expect(ipInRanges("203.0.113.255", ranges)).toBe(true);
    expect(ipInRanges("203.0.112.255", ranges)).toBe(false);
    expect(ipInRanges("203.0.114.0", ranges)).toBe(false);
  });

  it("matches a single-address range exactly", () => {
    expect(ipInRanges("198.51.100.7", ranges)).toBe(true);
    expect(ipInRanges("198.51.100.8", ranges)).toBe(false);
  });

  it("matches IPv6, and IPv4 written the IPv6 way", () => {
    expect(ipInRanges("2001:db8:aa:1::5", ranges)).toBe(true);
    expect(ipInRanges("2001:db8:ab::5", ranges)).toBe(false);
    expect(ipInRanges("::ffff:203.0.113.9", ranges)).toBe(true);
  });

  it("rejects anything that is not an address", () => {
    for (const bad of ["", "not-an-ip", "203.0.113", "203.0.113.256", "1:2:3", "203.0.113.5, 198.51.100.7"]) {
      expect(ipInRanges(bad, ranges)).toBe(false);
    }
  });

  it("skips entries that do not parse, and reads a broken file as no list", () => {
    expect(rangesFromPublishedFile({ prefixes: [{ ipv4Prefix: "203.0.113.0/40" }, { other: 1 }, null] })).toEqual([]);
    expect(rangesFromPublishedFile(null)).toEqual([]);
    expect(rangesFromPublishedFile({ prefixes: "x" })).toEqual([]);
    expect(parseRange("203.0.113.0/24/1")).toBeNull();
  });
});

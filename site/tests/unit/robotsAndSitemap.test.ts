// @vitest-environment node
// Spec: docs/spec-ai-search.md, acceptance check 3.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap, { SITEMAP_PATHS } from "@/app/sitemap";
import { AI_BOTS } from "@/lib/aiBots";

describe("robots.txt", () => {
  const file = robots();
  const rules = Array.isArray(file.rules) ? file.rules : [file.rules];

  it("lets every crawler in, so no AI bot is blocked", () => {
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatchObject({ userAgent: "*", allow: "/" });
    // No rule names a bot, so none of the logged bots can be shut out by mistake.
    for (const bot of AI_BOTS) expect(JSON.stringify(rules)).not.toContain(bot.token);
  });

  it("keeps crawlers out of the lead API only", () => {
    expect(rules[0].disallow).toBe("/api/");
  });

  it("points to the sitemap", () => {
    expect(file.sitemap).toBe("https://roadwren-demo.vercel.app/sitemap.xml");
  });
});

describe("sitemap.xml", () => {
  it("lists every key page the crawlability check reads, and nothing else", () => {
    const keyPages = JSON.parse(readFileSync("../pipelines/ai_crawl/key_pages.json", "utf8")).pages.map(
      (page: { path: string }) => page.path,
    );
    expect([...SITEMAP_PATHS].sort()).toEqual([...keyPages].sort());
    expect(sitemap().map((entry) => entry.url)).toContain("https://roadwren-demo.vercel.app/pricing");
    expect(sitemap().map((entry) => entry.url)).toContain("https://roadwren-demo.vercel.app");
  });
});

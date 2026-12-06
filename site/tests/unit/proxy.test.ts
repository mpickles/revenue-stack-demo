// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NextFetchEvent } from "next/server";
import { NextRequest } from "next/server";

const logAiCrawl = vi.hoisted(() => vi.fn(async () => null));
vi.mock("@/lib/aiCrawlLog", () => ({ logAiCrawl }));

import { config, proxy } from "@/proxy";

const run = (userAgent: string) => {
  const waitUntil = vi.fn();
  const request = new NextRequest("https://site.test/pricing?utm_source=x", { headers: { "user-agent": userAgent } });
  const response = proxy(request, { waitUntil } as unknown as NextFetchEvent);
  return { response, waitUntil };
};

describe("the proxy", () => {
  it("passes an AI bot's request on and logs it after the response", () => {
    logAiCrawl.mockClear();
    const { response, waitUntil } = run("Mozilla/5.0 (compatible; ClaudeBot/1.0)");
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(waitUntil).toHaveBeenCalledTimes(1);
    expect(logAiCrawl).toHaveBeenCalledWith(
      expect.objectContaining({ origin: "https://site.test", pathname: "/pricing" }),
    );
  });

  it("passes a normal visitor on and logs nothing", () => {
    logAiCrawl.mockClear();
    const { response, waitUntil } = run("Mozilla/5.0 (Macintosh) Safari/605.1.15");
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(waitUntil).not.toHaveBeenCalled();
    expect(logAiCrawl).not.toHaveBeenCalled();
  });

  it("is not run for build files or the lead API", () => {
    const pattern = new RegExp(`^${config.matcher[0]}$`);
    expect(pattern.test("/_next/static/chunk.js")).toBe(false);
    expect(pattern.test("/api/lead")).toBe(false);
    expect(pattern.test("/pricing")).toBe(true);
    expect(pattern.test("/")).toBe(true);
  });
});

// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { Notion } from "@/lib/lead-agent/notion";
import { RetryableError, withRetry } from "@/lib/lead-agent/retry";
import { lead } from "./helpers";

const draft = { fleet_size: 60, vehicle_use: "delivery" as const, reason: "Good fit.", note: "Hello" };

function fakeNotion(...replies: unknown[]) {
  const send = vi.fn(async (_url: any, _init: any) => Response.json(replies.shift()));
  const body = (call: number) => JSON.parse(send.mock.calls[call][1].body);
  return { notion: new Notion("t", send as unknown as typeof fetch), send, body };
}

const rich = (text: string) => ({ rich_text: [{ plain_text: text }] });
const row = (status: string, note: string, original = "Hello") => ({
  id: "1", url: "u", last_edited_time: "2026-12-26T00:00:00Z",
  properties: { Lead: rich("T1"), Route: rich("sales"), Status: { select: { name: status } }, Note: rich(note), "Agent's note": rich(original) },
});

describe("Notion", () => {
  it("adds a draft that needs approval", async () => {
    const { notion, body } = fakeNotion({ results: [], has_more: false }, { url: "new" });
    expect(await notion.saveDraft("table", lead(), draft)).toBe("new");
    expect(body(1).properties.Status.select.name).toBe("Needs approval");
  });
  it("does not add a second draft while one is waiting", async () => {
    const { notion, send } = fakeNotion({ results: [row("Needs approval", "Hello")], has_more: false });
    expect(await notion.saveDraft("table", lead(), draft)).toBe("u");
    expect(send).toHaveBeenCalledTimes(1);
  });
  it("reads what the person decided, over more than one page", async () => {
    const { notion } = fakeNotion(
      { results: [row("Approved", "Hello"), row("Approved", "Hello there")], has_more: true, next_cursor: "c" },
      { results: [row("Rejected", "Hello"), row("Needs approval", "Hello")], has_more: false },
    );
    expect((await notion.outcomes("table")).map((o) => o.decision)).toEqual(["approved as written", "edited", "rejected"]);
  });
});

describe("withRetry", () => {
  it("tries again only when it is safe to", async () => {
    const busy = vi.fn().mockRejectedValueOnce(new RetryableError()).mockResolvedValue("ok");
    expect(await withRetry(busy, [0])).toBe("ok");
    const broken = vi.fn().mockRejectedValue(new Error("no"));
    await expect(withRetry(broken, [0])).rejects.toThrow("no");
    expect(broken).toHaveBeenCalledTimes(1);
  });
});

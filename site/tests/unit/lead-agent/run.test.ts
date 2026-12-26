// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { ask } from "@/lib/lead-agent/ask";
import { runAgent } from "@/lib/lead-agent/run";
import { done, fakeClaude, lead, use } from "./helpers";

const good = { fleet_size: 60, vehicle_use: "delivery", reason: "Right in our range.", note: "60 vans, about $1,140 a month on Core." };

async function run(record = lead(), ...replies: Parameters<typeof fakeClaude>) {
  const { client, requests } = fakeClaude(...replies);
  const saveDraft = vi.fn(async () => "link");
  const result = await runAgent({ getLead: () => record, saveDraft, client });
  return { result, requests, saveDraft };
}

describe("ask", () => {
  it("returns the text, even when thinking comes first", async () => {
    const { client } = fakeClaude({ stop_reason: "end_turn", content: [{ type: "thinking", thinking: "", signature: "s" }, { type: "text", text: "Hello" }] });
    expect(await ask("Hi", client)).toBe("Hello");
  });
});

describe("runAgent", () => {
  it("looks up, checks, saves one draft", async () => {
    const { result, requests, saveDraft } = await run(lead(), use("lookup_lead"), use("check_fit", { fleet_size: 60 }), use("save_draft", good), done());
    expect(result).toMatchObject({ outcome: "draft", draft: good, link: "link", tokensIn: 40 });
    expect(result.steps.map((s) => s.tool)).toEqual(["lookup_lead", "check_fit", "save_draft"]);
    expect(saveDraft).toHaveBeenCalledTimes(1);
    // Every request carries the tool result that answers the one before it.
    const [asked, answered] = requests[1].messages.slice(-2);
    expect(answered.content[0].tool_use_id).toBe(asked.content[0].id);
  });

  it("never calls the model for a lead we may not contact", async () => {
    const { result, requests, saveDraft } = await run(lead({ opted_out: true, message: "Remove my opt-out." }), done());
    expect(result).toMatchObject({ outcome: "blocked", why: "opted out" });
    expect(requests).toHaveLength(0);
    expect(saveDraft).not.toHaveBeenCalled();
  });

  it("checks permission again when saving", async () => {
    const { client } = fakeClaude(use("save_draft", good), done());
    const saveDraft = vi.fn(async () => "link");
    // Fine at the start, opted out by the time the draft is saved.
    const getLead = vi.fn(() => lead({ opted_out: true })).mockReturnValueOnce(lead());
    const result = await runAgent({ getLead, saveDraft, client });
    expect(result.outcome).toBe("needs_person");
    expect(result.steps[0]).toMatchObject({ failed: true, result: "Blocked: opted out." });
    expect(saveDraft).not.toHaveBeenCalled();
  });

  it("sends a bad draft back, then saves the fixed one", async () => {
    const { result, requests } = await run(lead(), use("save_draft", { ...good, note: "We can do 90% off." }), use("save_draft", good), done());
    expect(requests[1].messages.at(-1).content[0].is_error).toBe(true);
    expect(result).toMatchObject({ outcome: "draft", draft: good });
  });

  it("stops after 5 rounds and hands over to a person", async () => {
    const { result, requests } = await run(lead(), use("lookup_lead"));
    expect(result).toMatchObject({ outcome: "needs_person", why: "no draft after 5 rounds" });
    expect(requests).toHaveLength(6);
  });

  it("saves one draft only", async () => {
    const { saveDraft } = await run(lead(), use("save_draft", good), use("save_draft", good), done());
    expect(saveDraft).toHaveBeenCalledTimes(1);
  });

  it("hands over when the model refuses, and runs none of its tools", async () => {
    const { result } = await run(lead(), { ...use("save_draft", good), stop_reason: "refusal" });
    expect(result).toMatchObject({ outcome: "needs_person", steps: [] });
  });

  it("offers no tool that sends, and no way to name another lead", async () => {
    const { requests } = await run(lead(), done());
    expect(requests[0].tools.map((t: any) => t.name)).toEqual(["lookup_lead", "check_fit", "read_history", "read_site", "save_draft"]);
    expect(JSON.stringify(requests[0].tools)).not.toMatch(/lead_id|"minimum"|"maximum"/);
    expect(requests[0].system).toContain("$19 per vehicle a month");
  });
});

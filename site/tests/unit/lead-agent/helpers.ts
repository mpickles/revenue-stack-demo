import Anthropic from "@anthropic-ai/sdk";
import type { Lead } from "@/lib/lead-agent/leads";

export const lead = (changes: Partial<Lead> = {}): Lead => ({
  id: "T1", name: "Test Person", company: "Test Vans", email: "test@vans.example.com",
  fleet_size: 60, vehicle_use: "delivery", wants_demo: true, message: "", owner: "Priya",
  rep_status: "new", opted_out: false, last_contacted_days_ago: null, past_notes: [], company_page: "",
  ...changes,
});

type Reply = { stop_reason: string; content: unknown[] };
let calls = 0;
export const use = (name: string, input: unknown = {}): Reply => ({
  stop_reason: "tool_use", content: [{ type: "tool_use", id: `toolu_${++calls}`, name, input }],
});
export const done = (text = "Done."): Reply => ({ stop_reason: "end_turn", content: [{ type: "text", text }] });

// The real SDK client, with canned replies in place of the network.
// The last reply repeats, so one reply can stand for a model that never stops.
export function fakeClaude(...replies: Reply[]) {
  const requests: any[] = [];
  const client = new Anthropic({
    apiKey: "test",
    maxRetries: 0,
    fetch: async (_url, init) => {
      requests.push(JSON.parse(String(init?.body)));
      const reply = replies[Math.min(requests.length, replies.length) - 1];
      return Response.json({
        id: "msg", type: "message", role: "assistant", model: "test", stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 5 }, ...reply,
      });
    },
  });
  return { client, requests };
}

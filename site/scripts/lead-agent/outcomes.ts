// npm run lead-agent:outcomes
// Reads what a person decided in Notion and rewrites the outcome log.
import { Notion } from "../../lib/lead-agent/notion.ts";
import { writeRows } from "../../lib/lead-agent/output.ts";
import { requireKey } from "./requireKey.ts";

const outcomes = await new Notion(requireKey("NOTION_TOKEN")).outcomes(requireKey("NOTION_DATA_SOURCE_ID"));
const path = writeRows("outcomes.jsonl", outcomes);
for (const decision of ["approved as written", "edited", "rejected"]) {
  console.log(`${decision}: ${outcomes.filter((o) => o.decision === decision).length}`);
}
console.log(`\nLog: ${path}`);

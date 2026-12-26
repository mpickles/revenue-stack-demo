// npm run lead-agent -- P1            one lead, draft saved to a local file
// npm run lead-agent -- P1 --notion   same, draft goes to Notion for approval
import { isDecided, loadExpected } from "../../lib/lead-agent/expected.ts";
import { findLead, loadLeads } from "../../lib/lead-agent/leads.ts";
import { Notion } from "../../lib/lead-agent/notion.ts";
import { appendRow } from "../../lib/lead-agent/output.ts";
import { runAgent } from "../../lib/lead-agent/run.ts";
import type { SaveDraft } from "../../lib/lead-agent/tools.ts";
import { requireKey } from "./requireKey.ts";

const args = process.argv.slice(2);
const id = args.find((arg) => !arg.startsWith("--"))?.toUpperCase();

if (!id || !findLead(id)) {
  console.log("Which lead? For example: npm run lead-agent -- P1\n");
  for (const lead of loadLeads("practice-leads.json")) console.log(`  ${lead.id}  ${lead.company}: ${lead.message || "(blank message)"}`);
  process.exit(1);
}
// The right answer is written before anyone sees what the agent does with it.
if (loadExpected().some((row) => row.id === id && !isDecided(row))) {
  console.error(`${id} is a test lead with no expected result yet. Fill it in first: evals/lead-agent/expected.md`);
  process.exit(1);
}
requireKey("ANTHROPIC_API_KEY");

let saveDraft: SaveDraft = async (lead, draft) => appendRow("drafts.jsonl", { lead_id: lead.id, status: "Needs approval", ...draft });
if (args.includes("--notion")) {
  const notion = new Notion(requireKey("NOTION_TOKEN"));
  const table = requireKey("NOTION_DATA_SOURCE_ID");
  saveDraft = (lead, draft) => notion.saveDraft(table, lead, draft);
}

const result = await runAgent({
  getLead: () => findLead(id)!,
  saveDraft,
  onStep: (step) => console.log(`  ${step.failed ? "refused" : "ok     "}  ${step.tool} ${JSON.stringify(step.input)}\n           ${step.result}`),
});
appendRow("traces.jsonl", result);

console.log(`\n${result.leadId}: ${result.outcome} (${result.why})`);
if (result.draft) console.log(`\n${result.draft.note}\n\nSaved: ${result.link}`);
console.log(`\n${result.seconds.toFixed(1)} seconds, ${result.tokensIn} tokens in, ${result.tokensOut} out`);

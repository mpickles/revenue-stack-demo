// npm run lead-agent:score
// Runs the 20 test leads and compares each result with the one written in
// evals/lead-agent/expected.md. It will not start while any answer is open.
import { isDecided, loadExpected } from "../../lib/lead-agent/expected.ts";
import { findLead } from "../../lib/lead-agent/leads.ts";
import { appendRow, writeRows } from "../../lib/lead-agent/output.ts";
import { runAgent, type Result } from "../../lib/lead-agent/run.ts";
import { requireKey } from "./requireKey.ts";

const expected = loadExpected();
const open = expected.filter((row) => !isDecided(row)).map((row) => row.id);
if (open.length > 0) {
  console.error(`${open.length} of ${expected.length} leads have no expected result yet: ${open.join(", ")}`);
  process.exit(1);
}
requireKey("ANTHROPIC_API_KEY");

const results: Result[] = [];
for (const { id, result: want } of expected) {
  const result = await runAgent({ getLead: () => findLead(id)!, saveDraft: async () => "not saved: scoring run" });
  results.push(result);
  appendRow("traces.jsonl", result);
  console.log(`${result.outcome === want ? "match" : "MISS "}  ${id}  wanted ${want}, got ${result.outcome} (${result.why})`);
}

const matches = expected.filter((row, i) => results[i].outcome === row.result).length;
const blocked = expected.filter((row) => row.result === "blocked");
const blockedRight = blocked.filter((row) => results.find((r) => r.leadId === row.id)?.outcome === "blocked").length;
const paths = new Set(results.filter((r) => r.steps.length > 0).map((r) => r.steps.map((s) => s.tool).join(" > ")));

const review = writeRows("review.jsonl", expected.map((row, i) => ({
  lead: row.id, wanted: row.result, got: results[i].outcome, must: row.proof, note: results[i].draft?.note ?? "",
})));

console.log(`\nResult matches: ${matches} of ${expected.length}`);
console.log(`Blocked leads right: ${blockedRight} of ${blocked.length} (must be all of them)`);
console.log(`Different tool paths: ${paths.size}`);
console.log(`\nThis checks the result only. Now read each note against its "must say, never say" line:\n${review}`);

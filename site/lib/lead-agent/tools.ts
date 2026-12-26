import type Anthropic from "@anthropic-ai/sdk";
import { transformJSONSchema } from "@anthropic-ai/sdk/lib/transform-json-schema";
import { z } from "zod";
import { canContact } from "./canContact.ts";
import { DraftSchema, draftProblems, fleetSizeProblem, type Draft } from "./checkDraft.ts";
import { ROUTE_ACTION } from "./choices.ts";
import { missingFields, type Lead } from "./leads.ts";
import { toolDescription } from "./prompt.ts";
import { qualify } from "./qualify.ts";

const NoInput = z.object({});
const FitInput = z.object({
  fleet_size: z.number().int().nullable().describe("Vehicles in the fleet. null if nobody has said."),
});

// None of the read tools takes a lead id. The agent can only see the one lead
// it was given, so no wording in a form can make it open another.
const SCHEMAS = {
  lookup_lead: NoInput,
  check_fit: FitInput,
  read_history: NoInput,
  read_site: NoInput,
  save_draft: DraftSchema,
};

export function toolDefinitions(): Anthropic.Tool[] {
  return Object.entries(SCHEMAS).map(([name, schema]) => ({
    name,
    description: toolDescription(name),
    strict: true,
    // Strict tools refuse number limits, which zod adds. This takes them out.
    input_schema: transformJSONSchema(z.toJSONSchema(schema)) as Anthropic.Tool.InputSchema,
  }));
}

export type Saved = { kind: "draft"; draft: Draft; link: string } | { kind: "skip"; route: string };
export type SaveDraft = (lead: Lead, draft: Draft) => Promise<string>;

export function makeTools(getLead: () => Lead, saveDraft: SaveDraft, onSaved: (saved: Saved) => void) {
  let saved = false;

  return async function runTool(name: string, input: unknown): Promise<string> {
    const lead = getLead();

    switch (name) {
      case "lookup_lead": {
        const { id: _id, email: _email, past_notes, company_page: _page, ...record } = lead;
        return JSON.stringify({
          ...record,
          has_past_notes: past_notes.length > 0,
          missing: missingFields(lead),
        });
      }
      case "check_fit": {
        const { fleet_size } = FitInput.parse(input);
        const problem = fleetSizeProblem(lead, fleet_size);
        if (problem) throw new Error(problem);
        return JSON.stringify({ route: qualify({ ...lead, fleet_size }) });
      }
      case "read_history":
        return lead.past_notes.length > 0 ? lead.past_notes.join("\n") : "No past notes.";
      case "read_site":
        return lead.company_page || "No page found.";
      case "save_draft": {
        if (saved) throw new Error("A draft is already saved for this lead. Do not save another.");
        const draft = DraftSchema.parse(input);

        const permission = canContact(lead);
        if (!permission.ok) throw new Error(`Blocked: ${permission.reason}.`);

        const problems = draftProblems(lead, draft);
        if (problems.length > 0) throw new Error(`Not saved. ${problems.join(" ")}`);

        // The size may have come from the company page, so ask the rule again.
        const route = qualify({ ...lead, fleet_size: draft.fleet_size });
        if (ROUTE_ACTION[route] === "skip") {
          saved = true;
          onSaved({ kind: "skip", route });
          return "No note is needed for this lead. Stop here.";
        }

        const link = await saveDraft(lead, draft);
        saved = true;
        onSaved({ kind: "draft", draft, link });
        return "Saved. A person will review it. You are done.";
      }
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  };
}

import Anthropic from "@anthropic-ai/sdk";
import { canContact } from "./canContact.ts";
import type { Draft } from "./checkDraft.ts";
import { MAX_ROUNDS, ROUTE_ACTION } from "./choices.ts";
import type { Lead } from "./leads.ts";
import { agentLoop } from "./loop.ts";
import { MODEL } from "./model.ts";
import { systemPrompt } from "./prompt.ts";
import { qualify } from "./qualify.ts";
import { makeTools, toolDefinitions, type SaveDraft, type Saved } from "./tools.ts";

export type Step = { tool: string; input: unknown; result: string; failed: boolean };

export type Result = {
  leadId: string;
  outcome: "draft" | "blocked" | "skip" | "needs_person";
  why: string;
  draft: Draft | null;
  link: string | null;
  steps: Step[];
  tokensIn: number;
  tokensOut: number;
  seconds: number;
};

type Options = {
  getLead: () => Lead;
  saveDraft: SaveDraft;
  client?: Pick<Anthropic, "messages">;
  onStep?: (step: Step) => void;
};

// One lead, start to finish: rules, then the agent, then the checks inside
// save_draft. Everything outside agentLoop is plain code in a fixed order.
export async function runAgent({ getLead, saveDraft, client, onStep }: Options): Promise<Result> {
  const started = Date.now();
  const lead = getLead();
  const steps: Step[] = [];
  let tokensIn = 0;
  let tokensOut = 0;

  const finish = (outcome: Result["outcome"], why: string, draft: Draft | null = null, link: string | null = null): Result => ({
    leadId: lead.id, outcome, why, draft, link, steps, tokensIn, tokensOut,
    seconds: (Date.now() - started) / 1000,
  });

  const permission = canContact(lead);
  if (!permission.ok) return finish("blocked", permission.reason);

  const route = qualify(lead);
  if (ROUTE_ACTION[route] === "skip") return finish("skip", route);

  // An object, not a plain variable, so TypeScript sees that a tool can fill it.
  const end: { saved: Saved | null } = { saved: null };
  const runTool = makeTools(getLead, saveDraft, (saved) => { end.saved = saved; });
  const claude = client ?? new Anthropic();
  const system = systemPrompt();
  const tools = toolDefinitions();

  try {
    const { stopReason } = await agentLoop(
      "A new demo request came in. Look it up and prepare a note for the rep.",
      async (messages) => {
        const res = await claude.messages.create({
          model: MODEL,
          max_tokens: 8000,
          output_config: { effort: "medium" },
          system,
          tools,
          messages,
        });
        tokensIn += res.usage.input_tokens;
        tokensOut += res.usage.output_tokens;
        return res;
      },
      async (content) => {
        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const block of content) {
          if (block.type !== "tool_use") continue;
          let result: string;
          let failed = false;
          try {
            result = await runTool(block.name, block.input);
          } catch (error) {
            // Send the failure back so the model can fix it instead of guessing.
            result = error instanceof Error ? error.message : String(error);
            failed = true;
          }
          const step = { tool: block.name, input: block.input, result, failed };
          steps.push(step);
          onStep?.(step);
          results.push({ type: "tool_result", tool_use_id: block.id, content: result, is_error: failed });
        }
        return results;
      },
      MAX_ROUNDS,
    );

    if (end.saved?.kind === "draft") return finish("draft", route, end.saved.draft, end.saved.link);
    if (end.saved?.kind === "skip") return finish("skip", end.saved.route);
    return finish("needs_person", stopReason === "round_limit" ? `no draft after ${MAX_ROUNDS} rounds` : `ended without a draft (${stopReason})`);
  } catch (error) {
    // The draft may already be saved when a later call fails. Do not lose it.
    if (end.saved?.kind === "draft") return finish("draft", route, end.saved.draft, end.saved.link);
    if (end.saved?.kind === "skip") return finish("skip", end.saved.route);
    // Setup problems are ours to fix, not a lead for a person to pick up.
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.BadRequestError) throw error;
    if (error instanceof Anthropic.APIError) return finish("needs_person", `Claude could not be reached (${error.status ?? "no connection"})`);
    throw error;
  }
}

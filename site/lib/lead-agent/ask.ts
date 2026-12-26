import Anthropic from "@anthropic-ai/sdk";
import { MODEL } from "./model.ts";

// The smallest possible call to Claude: one question in, one answer out.
// The rest of the agent is this call, repeated, with tools.
export async function ask(question: string, client = new Anthropic()): Promise<string> {
  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 4000,
    messages: [{ role: "user", content: question }],
  });
  // The reply is a list of blocks, and the model's thinking can come first.
  // So pick the text blocks by type. Never assume the text is block 0.
  return res.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
}

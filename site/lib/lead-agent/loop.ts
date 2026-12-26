import type Anthropic from "@anthropic-ai/sdk";

export type CallClaude = (messages: Anthropic.MessageParam[]) => Promise<Anthropic.Message>;
export type RunTools = (content: Anthropic.ContentBlock[]) => Promise<Anthropic.ToolResultBlockParam[]>;

// Ask, run the tool it wants, send the result back, repeat until it is done.
// The messages list is all the model knows. It has no other memory.
export async function agentLoop(
  firstMessage: string,
  callClaude: CallClaude,
  runTools: RunTools,
  maxRounds: number,
): Promise<{ stopReason: string; rounds: number }> {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: firstMessage }];
  let res = await callClaude(messages);
  let rounds = 0;

  while (res.stop_reason === "tool_use") {
    if (rounds === maxRounds) return { stopReason: "round_limit", rounds };
    rounds += 1;
    messages.push({ role: "assistant", content: res.content });
    const results = await runTools(res.content);
    messages.push({ role: "user", content: results });
    res = await callClaude(messages);
  }

  return { stopReason: res.stop_reason ?? "unknown", rounds };
}

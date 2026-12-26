import { readFileSync } from "node:fs";
import { docsPath } from "./paths.ts";

// The words live in docs/lead-agent, so they can be edited without touching code.
function read(file: string): string {
  return readFileSync(docsPath(file), "utf8").replaceAll("\r\n", "\n");
}

// The text under a heading, up to the next heading of the same or higher level.
export function section(markdown: string, heading: string): string {
  const lines = markdown.split("\n");
  const start = lines.indexOf(heading);
  if (start === -1) throw new Error(`Heading not found: ${heading}`);
  const level = heading.indexOf(" ");
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => /^#+ /.test(line) && line.indexOf(" ") <= level);
  return rest.slice(0, end === -1 ? undefined : end).join("\n").trim();
}

export function systemPrompt(): string {
  const facts = read("facts.md");
  return [
    section(read("prompt.md"), "## System prompt"),
    `FACTS\n${section(facts, "## Facts")}`,
    `NOT IN FACTS\n${section(facts, "## Not in facts")}`,
  ].join("\n\n");
}

export function toolDescription(name: string): string {
  return section(read("prompt.md"), `### ${name}`);
}

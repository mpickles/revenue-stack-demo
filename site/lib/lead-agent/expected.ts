import { readFileSync } from "node:fs";
import { evalsPath } from "./paths.ts";

export type Expected = { id: string; result: string; proof: string };

const RESULTS = ["draft", "blocked", "skip"];

// Reads the table a person filled in: evals/lead-agent/expected.md.
export function parseExpected(markdown: string): Expected[] {
  return markdown.split("\n").flatMap((line) => {
    const cells = line.split("|").map((cell) => cell.trim());
    const id = /^(L\d+)\b/.exec(cells[1] ?? "")?.[1];
    if (!id) return [];
    return [{ id, result: cells[4].toLowerCase(), proof: cells[5] }];
  });
}

export function loadExpected(): Expected[] {
  return parseExpected(readFileSync(evalsPath("expected.md"), "utf8"));
}

export const isDecided = (row: Expected) => RESULTS.includes(row.result);

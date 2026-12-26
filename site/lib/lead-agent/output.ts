import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { evalsPath } from "./paths.ts";

const OUT = evalsPath("out");

export function appendRow(file: string, row: unknown): string {
  mkdirSync(OUT, { recursive: true });
  const path = join(OUT, file);
  appendFileSync(path, `${JSON.stringify(row)}\n`);
  return path;
}

export function writeRows(file: string, rows: unknown[]): string {
  mkdirSync(OUT, { recursive: true });
  const path = join(OUT, file);
  writeFileSync(path, rows.map((row) => `${JSON.stringify(row)}\n`).join(""));
  return path;
}

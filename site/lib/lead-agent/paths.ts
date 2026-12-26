import { join } from "node:path";

const REPO = join(import.meta.dirname, "../../..");
export const docsPath = (file: string) => join(REPO, "docs/lead-agent", file);
export const evalsPath = (file: string) => join(REPO, "evals/lead-agent", file);

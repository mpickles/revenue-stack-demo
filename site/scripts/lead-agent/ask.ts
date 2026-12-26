// npm run lead-agent:ask -- "Your question"
import { ask } from "../../lib/lead-agent/ask.ts";
import { requireKey } from "./requireKey.ts";

requireKey("ANTHROPIC_API_KEY");
console.log(await ask(process.argv[2] ?? "Sum up this lead in one sentence: 60 delivery vans, wants a demo."));

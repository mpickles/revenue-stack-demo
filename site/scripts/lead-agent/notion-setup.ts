// npm run lead-agent:notion-setup
// Makes the approval table on your Lead drafts page. Run it once.
import { Notion } from "../../lib/lead-agent/notion.ts";
import { requireKey } from "./requireKey.ts";

if (process.env.NOTION_DATA_SOURCE_ID) {
  console.error("NOTION_DATA_SOURCE_ID is already set, so the table exists. Nothing was made.");
  process.exit(1);
}
const id = await new Notion(requireKey("NOTION_TOKEN")).createTable(requireKey("NOTION_PAGE_ID"));
console.log(`Table made. Add this line to site/.env.local:\nNOTION_DATA_SOURCE_ID=${id}`);

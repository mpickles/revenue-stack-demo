import type { Draft } from "./checkDraft.ts";
import type { Lead } from "./leads.ts";
import { qualify } from "./qualify.ts";
import { RetryableError, withRetry } from "./retry.ts";

const VERSION = "2026-03-11";
export const STATUSES = ["Needs approval", "Approved", "Rejected"] as const;

type Row = { id: string; url: string; last_edited_time: string; properties: Record<string, any> };

const text = (content: string) => ({ rich_text: [{ text: { content } }] });
const plain = (property: any): string =>
  (property?.title ?? property?.rich_text ?? []).map((part: { plain_text: string }) => part.plain_text).join("");

export class Notion {
  private token: string;
  private send: typeof fetch;

  constructor(token: string, send: typeof fetch = fetch) {
    this.token = token;
    this.send = send;
  }

  private request(method: string, path: string, body: unknown): Promise<any> {
    return withRetry(async () => {
      const res = await this.send(`https://api.notion.com/v1/${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Notion-Version": VERSION,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (res.ok) return res.json();
      const problem = (await res.json().catch(() => ({}))) as { message?: string };
      const message = `Notion said ${res.status}: ${problem.message ?? "no details"}`;
      // 429 is "too many requests": nothing was saved, so trying again is safe.
      throw res.status === 429 ? new RetryableError(message) : new Error(message);
    });
  }

  // Makes the approval table on the Lead drafts page. Returns its id.
  async createTable(pageId: string): Promise<string> {
    const db = await this.request("POST", "databases", {
      parent: { type: "page_id", page_id: pageId },
      title: [{ text: { content: "Lead drafts" } }],
      initial_data_source: {
        properties: {
          Company: { title: {} },
          Status: { select: { options: STATUSES.map((name) => ({ name })) } },
          Note: { rich_text: {} },
          Why: { rich_text: {} },
          "Fleet size": { number: {} },
          Route: { rich_text: {} },
          Lead: { rich_text: {} },
          "Agent's note": { rich_text: {} },
        },
      },
    });
    return db.data_sources[0].id;
  }

  private async rows(dataSourceId: string, filter?: unknown): Promise<Row[]> {
    const found: Row[] = [];
    let cursor: string | undefined;
    do {
      const page = await this.request("POST", `data_sources/${dataSourceId}/query`, {
        ...(filter ? { filter } : {}),
        ...(cursor ? { start_cursor: cursor } : {}),
      });
      found.push(...page.results);
      cursor = page.has_more ? page.next_cursor : undefined;
    } while (cursor);
    return found;
  }

  // Adds the draft for a person to approve. If the same lead already has one
  // waiting, returns that one, so running twice never makes two.
  async saveDraft(dataSourceId: string, lead: Lead, draft: Draft): Promise<string> {
    const [waiting] = await this.rows(dataSourceId, {
      and: [
        { property: "Lead", rich_text: { equals: lead.id } },
        { property: "Status", select: { equals: "Needs approval" } },
      ],
    });
    if (waiting) return waiting.url;

    const row = await this.request("POST", "pages", {
      parent: { type: "data_source_id", data_source_id: dataSourceId },
      properties: {
        Company: { title: [{ text: { content: lead.company } }] },
        Status: { select: { name: "Needs approval" } },
        Note: text(draft.note),
        Why: text(draft.reason),
        "Fleet size": { number: draft.fleet_size },
        Route: text(qualify({ ...lead, fleet_size: draft.fleet_size })),
        Lead: text(lead.id),
        // The untouched copy. Comparing it with Note shows what a person changed.
        "Agent's note": text(draft.note),
      },
    });
    return row.url;
  }

  // What the person decided about each draft. Drafts still waiting are left out.
  async outcomes(dataSourceId: string): Promise<Outcome[]> {
    return (await this.rows(dataSourceId)).flatMap((row) => {
      const p = row.properties;
      const status = p.Status?.select?.name;
      if (status !== "Approved" && status !== "Rejected") return [];
      const edited = plain(p.Note) !== plain(p["Agent's note"]);
      return [{
        lead_id: plain(p.Lead),
        route: plain(p.Route),
        decision: status === "Rejected" ? "rejected" : edited ? "edited" : "approved as written",
        time: row.last_edited_time,
      }];
    });
  }
}

export type Outcome = {
  lead_id: string;
  route: string;
  decision: "approved as written" | "edited" | "rejected";
  time: string;
};

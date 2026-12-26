import { QUIET_DAYS } from "./choices.ts";
import type { Lead } from "./leads.ts";

export type Permission = { ok: true } | { ok: false; reason: string };

// May we contact this lead at all? Runs before the agent starts, and again
// before a draft is saved. Having an owner is fine: routing gives every good
// lead an owner. Only a rep who has started work on it blocks the agent.
export function canContact(lead: Pick<Lead, "opted_out" | "rep_status" | "last_contacted_days_ago">): Permission {
  if (lead.opted_out) return { ok: false, reason: "opted out" };
  if (lead.rep_status === "working") return { ok: false, reason: "a rep is already working it" };
  if (lead.last_contacted_days_ago !== null && lead.last_contacted_days_ago <= QUIET_DAYS) {
    return { ok: false, reason: `contacted in the last ${QUIET_DAYS} days` };
  }
  return { ok: true };
}

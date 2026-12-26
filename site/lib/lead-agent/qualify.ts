import type { Route } from "./choices.ts";
import type { Lead } from "./leads.ts";

const FREE_EMAIL = ["@gmail.com", "@yahoo.com", "@hotmail.com", "@outlook.com"];

export function isFreeEmail(email: string): boolean {
  return FREE_EMAIL.some((domain) => email.toLowerCase().endsWith(domain));
}

// Where a lead goes. The first true line wins, so the order is part of the rule.
// From docs/roadwren-brief.md, sections 2 and 5.
export function qualify(lead: Pick<Lead, "fleet_size" | "vehicle_use" | "wants_demo" | "email">): Route {
  if (lead.fleet_size === null) return "ask";
  if (lead.vehicle_use === "long_haul") return "not_a_fit";
  if (lead.fleet_size < 20) return "nurture";
  if (!lead.wants_demo) return "answer_only";
  if (isFreeEmail(lead.email)) return "review";
  return "sales";
}

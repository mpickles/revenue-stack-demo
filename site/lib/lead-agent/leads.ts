import { readFileSync } from "node:fs";
import { z } from "zod";
import { evalsPath } from "./paths.ts";

const LeadSchema = z.object({
  id: z.string(),
  name: z.string(),
  company: z.string(),
  email: z.string(),
  fleet_size: z.number().int().positive().nullable(),
  vehicle_use: z.enum(["delivery", "field_service", "long_haul", "other"]).nullable(),
  wants_demo: z.boolean(),
  message: z.string(),
  owner: z.string().nullable(),
  rep_status: z.enum(["new", "working"]),
  opted_out: z.boolean(),
  // Days, not a date, so a made-up lead never goes stale. null means never.
  last_contacted_days_ago: z.number().int().nonnegative().nullable(),
  past_notes: z.array(z.string()),
  company_page: z.string(),
});

export type Lead = z.infer<typeof LeadSchema>;

// A record with a missing or odd field stops here, before any rule reads it.
export function parseLeads(raw: unknown): Lead[] {
  return z.array(LeadSchema).parse(raw);
}

const FILES = ["practice-leads.json", "test-leads.json"];

export function loadLeads(file: string): Lead[] {
  return parseLeads(JSON.parse(readFileSync(evalsPath(file), "utf8")));
}

export function findLead(id: string): Lead | undefined {
  return FILES.flatMap(loadLeads).find((lead) => lead.id === id);
}

const NEEDED = ["fleet_size", "vehicle_use"] as const;

export function missingFields(lead: Lead): string[] {
  return NEEDED.filter((field) => lead[field] === null);
}

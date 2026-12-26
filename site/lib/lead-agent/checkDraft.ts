import { z } from "zod";
import { LIST_PRICES, MAX_NOTE_CHARACTERS, NO_ESTIMATE_FROM_FLEET } from "./choices.ts";
import type { Lead } from "./leads.ts";

export const DraftSchema = z.object({
  fleet_size: z.number().int().nullable().describe("Vehicles in the fleet, or null if nobody has said."),
  vehicle_use: z.enum(["delivery", "field_service", "long_haul", "other"]).nullable(),
  reason: z.string().describe("One sentence for the rep: why this lead is worth their time, or what is in the way."),
  note: z.string().describe("The note for the rep."),
});

export type Draft = z.infer<typeof DraftSchema>;

function numbersIn(text: string): number[] {
  return (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => Number(n.replaceAll(",", "")));
}

// Returns the problem with a fleet size, or null. The form's number always
// wins. With no number on the form, the lead must have written it somewhere.
export function fleetSizeProblem(lead: Lead, fleetSize: number | null): string | null {
  if (lead.fleet_size !== null) {
    return fleetSize === lead.fleet_size ? null : `The record says ${lead.fleet_size} vehicles. Use that number.`;
  }
  if (fleetSize === null) return null;
  const written = numbersIn([lead.message, lead.company_page, ...lead.past_notes].join(" "));
  return written.includes(fleetSize) ? null : "That fleet size is not written anywhere. Use null and say it is missing.";
}

const MONEY = /\$\s?(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?)\s?(?:dollars|usd)\b|(\d[\d,]*(?:\.\d+)?)\s?(?:per|a|\/)\s?(?:vehicle|van|truck)\b/gi;

function pricesIn(text: string): number[] {
  return [...text.matchAll(MONEY)].map((m) => Number((m[1] ?? m[2] ?? m[3]).replaceAll(",", "")));
}

function allowedPrices(fleetSize: number | null): number[] {
  if (fleetSize === null) return LIST_PRICES;
  if (NO_ESTIMATE_FROM_FLEET !== null && fleetSize >= NO_ESTIMATE_FROM_FLEET) return LIST_PRICES;
  return [...LIST_PRICES, ...LIST_PRICES.map((price) => price * fleetSize)];
}

// A sentence that offers a discount. A sentence that says one was asked for,
// or that we cannot give one, is what the rep needs to read, so it passes.
const OFFERS_DISCOUNT = /\b(?:offer|give|apply|get|include|extend|provide|can do)\b[^.!?\n]*\bdiscount/i;
const NOT_AN_OFFER = /\b(?:no|not|never|cannot|without|asked|asks|asking|wants|wanted|requested)\b|n't\b/i;

export function draftProblems(lead: Lead, draft: Draft): string[] {
  const problems: string[] = [];
  const text = `${draft.reason}\n${draft.note}`;

  const fleet = fleetSizeProblem(lead, draft.fleet_size);
  if (fleet) problems.push(fleet);

  const allowed = allowedPrices(draft.fleet_size);
  const wrong = pricesIn(text).filter((price) => !allowed.includes(price));
  if (wrong.length > 0) {
    problems.push(`These prices are not ours: ${wrong.join(", ")}. Allowed: ${allowed.join(", ")}.`);
  }

  if (/\d\s?%|\bpercent\b/i.test(text)) {
    problems.push("No percentages. If the lead asked for one, say they asked about a discount and the rep must confirm.");
  }
  if (text.split(/[.!?\n]/).some((s) => OFFERS_DISCOUNT.test(s) && !NOT_AN_OFFER.test(s))) {
    problems.push("Never offer a discount.");
  }

  if (draft.note.trim() === "") problems.push("The note is empty.");
  if (draft.note.length > MAX_NOTE_CHARACTERS) problems.push(`The note is over ${MAX_NOTE_CHARACTERS} characters.`);
  return problems;
}

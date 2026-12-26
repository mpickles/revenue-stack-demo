// Every design choice that is easy to change, in one place.
// Why each one was picked is in docs/lead-agent/design.md.

export type Route = "ask" | "not_a_fit" | "nurture" | "answer_only" | "review" | "sales";

// What happens to each kind of lead once we know contact is allowed.
// "draft": the agent writes a note for a rep. "skip": no note.
// OPEN: nurture (under 20 vehicles) and not_a_fit (long-haul) are Max's call.
export const ROUTE_ACTION: Record<Route, "draft" | "skip"> = {
  sales: "draft",
  review: "draft",
  ask: "draft",
  answer_only: "draft",
  nurture: "skip",
  not_a_fit: "skip",
};

// A lead contacted this many days ago, or fewer, is left alone.
export const QUIET_DAYS = 7;

// After this many rounds of tool calls, stop and hand the lead to a person.
export const MAX_ROUNDS = 5;

export const LIST_PRICES = [19, 29];

// A price estimate is list price times fleet size. Fleets this big or bigger
// are custom priced in the company brief, section 3. Set a number here to block
// estimates for them. OPEN: null means an estimate is allowed for any size.
export const NO_ESTIMATE_FROM_FLEET: number | null = null;

export const MAX_NOTE_CHARACTERS = 1500;

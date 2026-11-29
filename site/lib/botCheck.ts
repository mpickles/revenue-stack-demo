// Two cheap checks for a form-filling bot. A lead that trips either one gets
// the same thanks as anyone else and is not sent to a CRM, so the bot learns
// nothing. Rules: docs/roadwren-brief.md, section 5.

// The form has one field a person never sees or fills. A bot that fills every
// input fills this one too.
export const TRAP_FIELD = "website";

// Time from the form appearing to the submit, in milliseconds, measured in the
// browser. Five fields cannot be typed in under three seconds.
export const TIMING_FIELD = "form_ms";
export const MIN_FORM_MS = 3000;

export type BotVerdict = { bot: false } | { bot: true; reason: "trap" | "too_fast" };

// A body with neither field is let through: an older page, or a test, sends
// neither. So this stops a bot that fills in the real form, not a script that
// posts to the API directly. The limit on sends per address is the guard there.
export function checkForBot(body: unknown): BotVerdict {
  const fields = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const trap = fields[TRAP_FIELD];
  if (typeof trap === "string" && trap.trim() !== "") return { bot: true, reason: "trap" };
  const elapsed = fields[TIMING_FIELD];
  if (typeof elapsed === "number" && Number.isFinite(elapsed) && elapsed < MIN_FORM_MS) {
    return { bot: true, reason: "too_fast" };
  }
  return { bot: false };
}

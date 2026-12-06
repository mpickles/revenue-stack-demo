// "How did you hear about us?" on the /demo form. Spec: docs/spec-site.md.
//
// Why it exists: click IDs and UTMs only see a visit that arrives with a
// label. Most people who first met the company in an AI answer, a podcast or
// a conversation arrive later with no label at all, and tracking files them
// as Direct. The only way to learn that is to ask. The answer is the
// visitor's own account (self-reported source), stored next to what the
// tracking saw, so the two can be compared.
//
// The value is sent to the CRM. The label is what the visitor reads.
export const HEARD_FROM_OPTIONS = [
  ["search_engine", "Search engine (Google, Bing)"],
  ["ai_assistant", "AI assistant (ChatGPT, Gemini, Claude, Perplexity)"],
  ["word_of_mouth", "Colleague or friend"],
  ["social_media", "Social media"],
  ["review_site", "Review or comparison site"],
  ["event_webinar", "Event or webinar"],
  ["podcast_newsletter", "Podcast or newsletter"],
  ["other", "Other"],
] as const;

export type HeardFrom = (typeof HEARD_FROM_OPTIONS)[number][0];

export const HEARD_FROM_FIELD = "heard_from";

export function isHeardFrom(value: unknown): value is HeardFrom {
  return HEARD_FROM_OPTIONS.some(([option]) => option === value);
}

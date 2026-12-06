// The crawlers the site logs. Spec: docs/spec-ai-search.md, part 1.
//
// Eight AI bots from OpenAI, Anthropic and Perplexity. Google's agent, Apple's
// crawler and Meta's crawler. And the two search engine crawlers whose indexes
// feed AI answers: Googlebot (AI Overviews, AI Mode, Gemini) and Bingbot
// (Copilot). Neither search engine runs a separate AI crawler, so without
// those two the log would be blind to the largest AI surfaces.
//
// Each AI company runs separate bots for three purposes, the grouping Cloudflare
// Radar reports: training a model, building a search index, and fetching a
// page live because a person asked a question. Each company also publishes the
// IP ranges its bots call from. A request only counts when its IP is in them.

export type CrawlPurpose = "training" | "search" | "user_action";

export type AiBot = {
  // The token to look for in the User-Agent header. Also the name stored.
  token: string;
  company: string;
  purpose: CrawlPurpose;
  // Where the company publishes the IP ranges for this bot. Null when it
  // publishes none: such a bot can never be verified by IP, only counted apart.
  rangesUrl: string | null;
};

const OPENAI = "OpenAI";
const ANTHROPIC = "Anthropic";
const PERPLEXITY = "Perplexity";
const GOOGLE = "Google";
const MICROSOFT = "Microsoft";
const APPLE = "Apple";
const META = "Meta";

// Anthropic publishes one list for all three of its bots.
const ANTHROPIC_RANGES = "https://claude.com/crawling/bots.json";

// Order matters only where one token contains another. None does today, but
// longer tokens come first so a new overlap cannot mislabel a request.
export const AI_BOTS: readonly AiBot[] = [
  { token: "OAI-SearchBot", company: OPENAI, purpose: "search", rangesUrl: "https://openai.com/searchbot.json" },
  { token: "ChatGPT-User", company: OPENAI, purpose: "user_action", rangesUrl: "https://openai.com/chatgpt-user.json" },
  { token: "GPTBot", company: OPENAI, purpose: "training", rangesUrl: "https://openai.com/gptbot.json" },
  { token: "Claude-SearchBot", company: ANTHROPIC, purpose: "search", rangesUrl: ANTHROPIC_RANGES },
  { token: "Claude-User", company: ANTHROPIC, purpose: "user_action", rangesUrl: ANTHROPIC_RANGES },
  { token: "ClaudeBot", company: ANTHROPIC, purpose: "training", rangesUrl: ANTHROPIC_RANGES },
  {
    token: "Perplexity-User",
    company: PERPLEXITY,
    purpose: "user_action",
    rangesUrl: "https://www.perplexity.ai/perplexity-user.json",
  },
  {
    token: "PerplexityBot",
    company: PERPLEXITY,
    purpose: "search",
    rangesUrl: "https://www.perplexity.ai/perplexitybot.json",
  },
  // Google's agent that browses for a person. Some of its requests are also
  // signed (see botSignature.ts). The IP list is the fallback Google asks for.
  {
    token: "Google-Agent",
    company: GOOGLE,
    purpose: "user_action",
    rangesUrl: "https://developers.google.com/static/crawling/ipranges/user-triggered-agents.json",
  },
  { token: "Applebot", company: APPLE, purpose: "search", rangesUrl: "https://search.developer.apple.com/applebot.json" },
  // Meta publishes no IP list, so its crawler is logged as unchecked, never verified.
  { token: "meta-externalagent", company: META, purpose: "training", rangesUrl: null },
  {
    token: "Googlebot",
    company: GOOGLE,
    purpose: "search",
    rangesUrl: "https://developers.google.com/static/crawling/ipranges/common-crawlers.json",
  },
  { token: "bingbot", company: MICROSOFT, purpose: "search", rangesUrl: "https://www.bing.com/toolbox/bingbot.json" },
];

// The bot a User-Agent header claims to be, or null for everyone else.
// A claim only: the IP check decides whether it is believed.
export function claimedBot(userAgent: string | null | undefined): AiBot | null {
  if (!userAgent) return null;
  const lower = userAgent.toLowerCase();
  return AI_BOTS.find((bot) => lower.includes(bot.token.toLowerCase())) ?? null;
}

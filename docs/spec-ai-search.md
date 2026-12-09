# Spec: Part 5, AI search optimization (AEO)

Status: partly built, then parked on Dec 8 2026 (owner's call). Built: the AI crawler log (part 1, tested, not collecting yet), robots rules and the sitemap, the attribute list, and the warehouse's AI search figures (parts 2 to 4, on made-up data). Not built: the gap agent and the control test. Replaces the Dec 5 draft that had a paid weekly tracker.

## Why
Buyers now ask ChatGPT, Perplexity, Gemini and Google's AI Overview which fleet software to buy, and get a written answer that names a few brands. A lead that starts there never shows up as a normal search click, and often never clicks at all (zero-click). Part 5 makes Roadwren easy for those engines to read and quote, measures what they do with it, and ties that to revenue.

The field calls this answer engine optimization (AEO), also generative engine optimization (GEO): structuring content so AI tools can understand, trust and cite it. Every system for it runs the same loop: measure, fix, measure again, prove it made money. Part 5 builds that loop. It is the fifth part of the GTM system and sits before the tracked site: the lead's path now starts at an AI answer.

## Cost and what is real
Everything runs at $0 except the gap agent (a few cents a run). There is no paid weekly tracker (see "Considered and turned down").

| Part | Data |
|---|---|
| 1. AI crawler logs | Real. Bots crawl every public site, a made-up company's too |
| 2. Prompt tracking | Made up, from the warehouse (`ai_check__ai_citations`) |
| 3. AI referral traffic | Made up in the warehouse; the GA4 channel itself is real on the live site |
| 4. Revenue attribution | Made up, from the warehouse (Stage 4, question 11) |
| 5. Content optimization | Real changes to the site; the control test runs on warehouse data |

## The five parts

### 1. AI crawler logs (bot analytics), built first
AI companies crawl for three purposes, the categories Cloudflare Radar reports: training (GPTBot, ClaudeBot), search indexing (OAI-SearchBot, Claude-SearchBot, PerplexityBot) and user action, a live fetch when a person asks a question (ChatGPT-User, Claude-User, Perplexity-User). They are separate bots: blocking a training bot does not hide the site from that company's search, but blocking its search bot does. The user action bots are the exception to robots.txt: OpenAI's documentation promises robots.txt compliance for GPTBot and OAI-SearchBot only, not ChatGPT-User, and Perplexity says the same of Perplexity-User, because the fetch is made for a person. So robots.txt controls training and search, not live fetches. GA4 cannot see any of them, because bots rarely run JavaScript. So the log is server-side.

- Site middleware records each request from a known AI user agent: GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User. Google-Extended is a robots.txt control, not a crawler, so it is set in robots rules and not logged. Googlebot and Bingbot are logged too, with the purpose search: Google's AI Overviews, AI Mode and Gemini read Googlebot's index, and Copilot reads Bing's, and neither runs a separate AI crawler. They are reported on their own lines, never added into the AI bot totals. Stored per row: day, bot, company, purpose (training, search or user action), page, status code. No IP address is stored.
- Verified, not trusted: a request only counts if its IP is inside the ranges that company publishes. Anything claiming a bot name from outside them is logged as unverified, not counted.
- Signed requests (Web Bot Auth): some AI agents drive a real browser, so they send a normal browser name and no bot name. Two of them sign their requests instead: OpenAI's cloud browser agent (signs as chatgpt.com) and, on some requests, Google-Agent (signs as agent.bot.goog). The log checks the signature (HTTP Message Signatures, RFC 9421, Ed25519) against the public key the signer posts on its own domain. A valid one is logged as signed and counted. A bad one is logged as unverified. Only signers on a fixed list are checked, and the key address comes from that list, never from the request.
- More bots: Google-Agent (user action, checked by signature, then by Google's published list), Applebot (search, Apple's published list), and Meta's crawler (training). Meta publishes no IP list, so its requests are always logged as unchecked.
- Four results: signed, verified, unverified, unchecked. Signed and verified count as crawls. Unchecked covers a list or key that could not be read, and a company that publishes none.
- What the log cannot see: an AI agent that drives the person's own browser sends no bot name and no signature. It is counted as a human. So every number in the report is a floor, and the report says so.
- Crawlability check: a script fetches each key page without running JavaScript and confirms the answer text, headings and schema are in the raw HTML.
- Output: crawls per bot and purpose per week, the pages each bot reads most, pages no AI bot has read, and the crawl-to-refer ratio per company (pages crawled / AI referral sessions from that company's assistant, the measure Cloudflare Radar publishes).
- `site/` middleware and a small store (the free tier of the host's storage).

### 2. Prompt tracking (AI visibility monitoring)
A fixed set of buyer questions (prompts) is asked of each engine every week, and each answer is stored with the brands it names and the links it gives. For now this runs on the warehouse's made-up table, `ai_check__ai_citations`: 20 prompts (8 category, 6 problem, 4 comparison, 2 price), 3 engines, 52 weeks.

The standard metrics, per engine and per week, never blended into one score, because engines cite very different sources:
- **Visibility score:** answers naming Roadwren / answers naming any brand.
- **Share of voice:** Roadwren mentions / all brand mentions in the same answers, each brand counted once per answer, against a fixed competitor list. Tools compute this differently, and a short competitor list inflates it, so the formula and the list are written on the report.
- **Citation share:** links to a Roadwren page / all links in the same answers.

AI answers are random by design: the same prompt rarely returns the same brands twice, and almost never in the same order (SparkToro and Gumshoe, 2,961 runs, 2026). So:
- Visibility is reported as a rate over many answers, with a 95% range, never from one answer. The warehouse data has 20 answers per engine a week, so a single week's range is wide (about plus or minus 20 points); trends are read over four-week windows. Real tracking would run each prompt several times a week.
- No "average position" or "rank in AI": order changes run to run, so it is noise. It is turned down below.
- A week-to-week change smaller than the range is reported as no change.

Mentions are found by text matching against a fixed list of names, not by a model deciding what it saw, so every number recomputes from the stored answers. A run that could not reach an engine is reported as unreachable, never as 0%. Sentiment and accuracy are named in the write-up as metrics the field uses, but not scored here: they need a model to judge, which turns down repeatability.

### 3. AI referral traffic
People who click a link inside an AI answer. Most setups file them as Referral, and some as Direct, because the AI app sends no referrer (warehouse planted problem 13).
- GA4 now has a default "AI Assistant" channel, but it only covers the assistants Google lists, and Perplexity and Claude are not on that list, so they still land in Referral. So: a custom channel group, "AI search", matching session source against chatgpt.com, chat.openai.com, perplexity.ai, gemini.google.com, copilot.microsoft.com and claude.ai, placed above Referral. Documented in `tagging/README.md`.
- Two blind spots, written on every report: AI app visits with no referrer land in Direct, and Google's AI Overviews and AI Mode clicks land in Organic Search. Both make AI traffic a lower bound.
- Warehouse: AI search sessions found by referrer or by utm_source, and the leads they bring.

### 4. Revenue attribution
The warehouse joins the weekly visibility metrics to AI search sessions, leads, pipeline, won revenue and sales cycle, against organic search (`mart_ai_search`, Stage 4 question 11). This is the step visibility tools usually stop short of. The written answer states its limit: visibility and traffic both grow over the year, so their link alone does not show cause; the control test does.

### 5. Content optimization, with a control test
**The citable site** (`site/`), following the field's best practices and the evidence behind them:
- Evidence: in the GEO paper (Aggarwal et al., KDD 2024), adding quotations raised a source's share of the answer 41%, statistics 31% and cited sources 27%, while keyword stuffing lowered it 8%. In Semrush's 2025 study of 304,805 cited URLs, cited pages scored higher on clarity and summarization (+33%), Q&A format (+25%) and section structure (+23%).
- A 30 to 60 word direct answer at the top of each key page.
- Question-shaped headings, short self-contained paragraphs of 1 to 3 sentences, lists and short tables.
- A trust block near the top: last-updated date, one or two cited sources, a short answer summary.
- Statistics, quotations and named sources in the copy, the changes with the most evidence.
- FAQ built from real buyer questions; schema matched to the page (Organization, FAQPage, Product). Evidence that schema itself raises citations is mixed, so it is done for correctness, not counted on as the lever.
- Sourced claims, a sitemap listing every page, robots rules that let the AI crawlers in (built Dec 6: `site/app/robots.ts`, `site/app/sitemap.ts`).
- A written list of what Roadwren wants answers to say, and what they should not say: [`ai-attributes.md`](ai-attributes.md).
- Pages refreshed on a schedule, because engines weigh recency.

**The gap agent and the test:**
1. **Find the gaps.** List the prompts where competitors are named and Roadwren is not.
2. **Split before acting.** Gaps are split at random into a test group and a control group, the same design as SEO split testing (split pages, not visitors; the control group shows what would have happened anyway). The split and the dates are saved before any content changes, so the result cannot be picked after the fact.
3. **Draft with an agent.** For each test-group gap, an agent drafts an answer-first section or FAQ entry in the style above. It writes to a draft only. A person approves before anything is published, the same rule as the rest of the system.
4. **Measure.** After four weeks, compare the change in visibility score and citation share between the groups (a difference in differences), with a 95% range. Limit stated on the report: on a real site, SEO split testing tools want about 1,000 visits a day to a section, which a small company does not have; testing on prompt visibility instead of traffic is what makes a test possible at that size.

On made-up data, step 4 needs the generator to know about the change: a new warehouse table, `content_changes` (prompt, group, date, approved), and a planted lift in the test group only. That is a later generator change, made before Stage 3 so no answer moves mid-stage.

## Terms (the field's words, used in the write-up and the interview)
AEO / GEO, answer engine, prompt, topic and tag (groups of prompts), visibility score, share of voice, citation share, sentiment, accuracy (no made-up facts), non-determinism (the same prompt gives different answers), zero-click, training / search / user-action crawler, crawl-to-refer ratio, crawlability, server-side tracking, AI referral traffic, dark AI traffic (AI visits that land in Direct), extractability (easy for AI to find, read and attribute), trust block, split test, control group.

## Considered and turned down
- **A paid weekly tracker on live engines.** A made-up company is never named by real engines, so it would chart 0% and prove nothing. Engine APIs also answer differently from the consumer apps people use, so an API tracker measures something close to, but not the same as, what buyers see. The warehouse data shows the same metrics at $0; the method carries over unchanged to a real brand.
- **llms.txt.** Large 2026 studies found AI crawlers almost never request it (Ahrefs: 97% of 137,210 domains' files got zero requests in May 2026). Crawl access, answer-first pages and clear structure do the work instead.
- **A model judging whether the brand was mentioned, or the sentiment.** Text matching is cheaper, repeatable and auditable.
- **Average position, or "rank in AI".** Repeated runs almost never return the same order (SparkToro and Gumshoe, 2026), so a position is noise. Visibility over many runs is the stable measure.

## Sources
- Aggarwal et al., GEO: Generative Engine Optimization, KDD 2024: https://arxiv.org/abs/2311.09735
- SparkToro and Gumshoe on repeated runs, via Search Engine Journal: https://www.searchenginejournal.com/ai-recommendations-change-nearly-every-query-sparktoro/566242
- Variability of citations as a measurement problem: https://arxiv.org/abs/2603.08924
- Semrush, content qualities and AI citations: https://semrush.com/blog/content-optimization-ai-search-study
- Cloudflare, crawl-to-refer ratio and crawl purpose: https://blog.cloudflare.com/ai-search-crawl-refer-ratio-on-radar and https://blog.cloudflare.com/ai-crawler-traffic-by-purpose-and-industry/
- GA4's AI Assistant channel and its gaps: https://searchenginejournal.com/ga4s-ai-assistant-channel-undercounts-your-ai-traffic-how-to-build-one-that-doesnt/580133
- SEO split testing design: https://searchpilot.com/resources/blog/what-is-seo-split-testing
- How AI visibility tools compute share of voice: https://buildd.co/p/best-ai-visibility-tools

## Acceptance checks
1. A request with a GPTBot user agent from a published OpenAI IP range is logged once, with day, bot, purpose and page, and no IP address. The same user agent from another IP is logged as unverified. A normal visitor is not logged.
2. The crawlability check passes on every key page: answer text, headings and schema present without JavaScript.
3. A schema validator passes on the FAQ and home pages; `sitemap.xml` loads and robots rules let the AI crawlers in.
3a. A request with a valid signature from a listed signer and a normal browser name is logged as signed, with its page. The same request with one signed line changed is logged as unverified. A signer not on the list is ignored and nothing is fetched for it.
4. A test visit with a chatgpt.com referrer lands in the "AI search" channel in GA4 DebugView, not in Referral.
5. The weekly metrics computed from `ai_check__ai_citations` match the warehouse answer key, per engine and week, with the unreachable weeks reported as unreachable, and each visibility rate carries its 95% range.
6. The agent never publishes: a run with no approval leaves the live site unchanged.
7. The test split is saved before any content changes, and the report reads only from that saved split.
8. No real company name appears anywhere in the repo.

## Build order
1. AI crawler logs (real data, starts collecting now).
2. AI search channel in GA4.
3. Citable site changes.
4. Metrics and question 11, in the warehouse after Stage 3.
5. `content_changes` in the generator, then the gap agent and the control test.

## Decisions for Max
1. **Gap agent model.** One model call per gap, a few cents a run. The key goes in `.env` under a name in `.env.example`.
2. **No new package.** Middleware and scripts use what the site and Python already have.

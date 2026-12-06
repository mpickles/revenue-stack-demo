# Spec: Part 5, AI search optimization (AEO)

Status: draft for Max's OK. Nothing is built yet. Replaces the Dec 5 draft that had a paid weekly tracker.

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
AI companies send two kinds of bot: indexing bots, which crawl to build a search index or training set, and on-demand retrieval bots, which fetch a page live when a person asks a question. GA4 cannot see either, because bots rarely run JavaScript. So the log is server-side.

- Site middleware records each request from a known AI user agent: GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User. Google-Extended is a robots.txt control, not a crawler, so it is set in robots rules and not logged. Stored per row: day, bot, company, kind (indexing or retrieval), page, status code. No IP address is stored.
- Verified, not trusted: a request only counts if its IP is inside the ranges that company publishes. Anything claiming a bot name from outside them is logged as unverified, not counted.
- Crawlability check: a script fetches each key page without running JavaScript and confirms the answer text, headings and schema are in the raw HTML.
- Output: crawls per bot and kind per week, the pages each bot reads most, and pages no AI bot has read.
- `site/` middleware and a small store (the free tier of the host's storage).

### 2. Prompt tracking (AI visibility monitoring)
A fixed set of buyer questions (prompts) is asked of each engine every week, and each answer is stored with the brands it names and the links it gives. For now this runs on the warehouse's made-up table, `ai_check__ai_citations`: 20 prompts (8 category, 6 problem, 4 comparison, 2 price), 3 engines, 52 weeks.

The standard metrics, per engine and per week, never blended into one score, because engines cite very different sources:
- **Visibility score:** answers naming Roadwren / answers naming any brand.
- **Share of voice:** Roadwren mentions / all brand mentions in the same answers.
- **Citation share:** links to a Roadwren page / all links in the same answers.
- **Average position:** where Roadwren comes in the list of brands named, when it is named.

Mentions are found by text matching against a fixed list of names, not by a model deciding what it saw, so every number recomputes from the stored answers. A run that could not reach an engine is reported as unreachable, never as 0%. Sentiment and accuracy are named in the write-up as metrics the field uses, but not scored here: they need a model to judge, which turns down repeatability.

### 3. AI referral traffic
People who click a link inside an AI answer. Most setups file them as Referral, and some as Direct, because the AI app sends no referrer (warehouse planted problem 13).
- GA4: a custom channel group, "AI search", matching the session source against chatgpt.com, perplexity.ai, gemini.google.com, copilot.microsoft.com and claude.ai, placed above Referral. Documented in `tagging/README.md`.
- Warehouse: AI search sessions found by referrer or by utm_source, and the leads they bring.

### 4. Revenue attribution
The warehouse joins the weekly visibility metrics to AI search sessions, leads, pipeline, won revenue and sales cycle, against organic search (`mart_ai_search`, Stage 4 question 11). This is the step visibility tools usually stop short of. The written answer states its limit: visibility and traffic both grow over the year, so their link alone does not show cause; the control test does.

### 5. Content optimization, with a control test
**The citable site** (`site/`), following the field's best practices:
- A 30 to 60 word direct answer at the top of each key page.
- Question-shaped headings, short self-contained paragraphs of 1 to 3 sentences, lists and short tables.
- A trust block near the top: last-updated date, one or two cited sources, a short answer summary.
- FAQ built from real buyer questions; schema matched to the page (Organization, FAQPage, Product).
- Sourced claims, a sitemap listing every page, robots rules that let the AI crawlers in.
- Pages refreshed on a schedule, because engines weigh recency.

**The gap agent and the test:**
1. **Find the gaps.** List the prompts where competitors are named and Roadwren is not.
2. **Split before acting.** Gaps are split at random into a test group and a control group. The split and the dates are saved before any content changes, so the result cannot be picked after the fact.
3. **Draft with an agent.** For each test-group gap, an agent drafts an answer-first section or FAQ entry in the style above. It writes to a draft only. A person approves before anything is published, the same rule as the rest of the system.
4. **Measure.** After four weeks, compare the change in visibility score and citation share between the groups.

On made-up data, step 4 needs the generator to know about the change: a new warehouse table, `content_changes` (prompt, group, date, approved), and a planted lift in the test group only. That is a later generator change, made before Stage 3 so no answer moves mid-stage.

## Terms (the field's words, used in the write-up and the interview)
AEO / GEO, answer engine, prompt, topic and tag (groups of prompts), visibility score, share of voice, citation share, average position, sentiment, accuracy (no made-up facts), zero-click, indexing bot, retrieval bot, crawlability, server-side tracking, AI referral traffic, extractability (easy for AI to find, read and attribute), trust block.

## Considered and turned down
- **A paid weekly tracker on live engines.** A made-up company is never named by real engines, so it would chart 0% and prove nothing. Engine APIs also answer differently from the consumer apps people use, so an API tracker measures something close to, but not the same as, what buyers see. The warehouse data shows the same metrics at $0; the method carries over unchanged to a real brand.
- **llms.txt.** Large 2026 studies found AI crawlers almost never request it (Ahrefs: 97% of 137,210 domains' files got zero requests in May 2026). Crawl access, answer-first pages and clear structure do the work instead.
- **A model judging whether the brand was mentioned, or the sentiment.** Text matching is cheaper, repeatable and auditable.

## Acceptance checks
1. A request with a GPTBot user agent from a published OpenAI IP range is logged once, with day, bot, kind and page, and no IP address. The same user agent from another IP is logged as unverified. A normal visitor is not logged.
2. The crawlability check passes on every key page: answer text, headings and schema present without JavaScript.
3. A schema validator passes on the FAQ and home pages; `sitemap.xml` loads and robots rules let the AI crawlers in.
4. A test visit with a chatgpt.com referrer lands in the "AI search" channel in GA4 DebugView, not in Referral.
5. The weekly metrics computed from `ai_check__ai_citations` match the warehouse answer key, per engine and week, with the unreachable weeks reported as unreachable.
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

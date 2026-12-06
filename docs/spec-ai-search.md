# Spec: Part 5, AI search and SEO

Status: draft for Max's OK. Nothing is built yet.

## Why
Buyers now ask ChatGPT, Perplexity, Gemini and Google's AI Overview which fleet software to buy, and get a written answer that names a few brands. A lead that starts there never shows up as a normal search click. Part 5 makes Roadwren easy for those engines to read and quote, measures the traffic they send, and checks every week whether they name and link Roadwren.

It is the fifth part of the GTM system, before the tracked site: the lead's path now starts at an AI answer.

## What it is (four pieces)

| Piece | What it does | Where |
|---|---|---|
| A. Citable site | Answer-first copy on the key pages, an FAQ built from real buyer questions, FAQ and Organization schema, question-shaped headings, sourced claims, a sitemap that lists every page, and robots rules that let AI crawlers read the public pages | `site/` |
| B. AI traffic in GA4 | A custom channel group, "AI search", for sessions from chatgpt.com, perplexity.ai, gemini.google.com, copilot.microsoft.com and claude.ai, above Referral so they are not counted there | GA4 admin, documented in `tagging/README.md` |
| C. AI crawler log | The site records each visit from a known AI crawler (GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, Google-Extended) by page and day, without storing IP addresses | `site/` middleware, a small store |
| D. Citation tracker | Once a week, a script asks each engine a fixed set of 20 buyer questions about fleet software, and records which brands are named and which pages are cited. Roadwren is stored by name; every other brand is stored as Competitor A, B, C, so no real company is in the repo | `agents/ai_search/` |

## The questions
20 fixed prompts in `agents/ai_search/prompts.csv`, written from the Roadwren brief: 8 category questions ("best fleet tracking software for a 30 van delivery company"), 6 problem questions ("how do I stop drivers idling"), 4 comparison questions, 2 price questions. Never edited after the first run, so weeks compare.

## What it reports
The three standard AI visibility metrics, per engine and per week, never blended into one score (engines cite very different sources):
- **Visibility score:** share of tracked answers that mention Roadwren.
- **Share of voice:** Roadwren's mentions as a share of all brand mentions in the same answers.
- **Citation share:** a Roadwren page's citations as a share of all citations.

Mentions are found by text matching against a fixed list of names and aliases, not by a model deciding what it saw, so every number can be recomputed from the stored answers.

Per engine and per week: share of answers that name Roadwren, share that link a Roadwren page, the pages cited, and the competitor labels named most. A run that cannot reach an engine says so and does not count as zero.

## Closing the loop: the gap agent and a control test
The tracker finds gaps; the system acts on them and proves whether acting worked.

1. **Find the gaps.** Each week, list the buyer questions where competitors are named and Roadwren is not.
2. **Draft with an agent.** For each gap, an agent drafts an answer-first page section or FAQ entry, with question-shaped headings and sourced claims. It writes to a draft only. A person approves before anything is published, the same rule as the rest of the system.
3. **Control test.** Gaps are split at random into two groups. Only one group gets new content; the other is left alone. After four weeks, compare the change in visibility score and citation share between the groups. The split and the dates are saved before the test starts, so the result cannot be picked after the fact.
4. **Tie it to revenue.** The warehouse (Stage 4, question 11) joins the weekly metrics to AI search sessions, leads, pipeline and won revenue.

Extra acceptance checks:
- The agent never publishes: a test run with no approval leaves the live site unchanged.
- The test split is saved before any content changes, and the report reads only from that saved split.

## Considered and turned down
- **llms.txt.** Large 2026 studies found AI crawlers almost never request it (Ahrefs: 97% of 137,210 domains' files got zero requests in May 2026). Crawl access, answer-first pages and clear structure do the work instead.
- **A model judging whether the brand was mentioned.** Text matching is cheaper, repeatable and auditable.

## Acceptance checks
1. A schema validator passes on the FAQ and home pages; `sitemap.xml` loads and robots rules let the AI crawlers in.
2. A test visit with a chatgpt.com referrer lands in the "AI search" channel in GA4 DebugView, not in Referral.
3. A request with a GPTBot user agent is logged once, with the page and day and no IP address. A normal visitor is not logged.
4. The tracker, run against saved sample answers, matches an answer key: brands found, Roadwren named or not, pages cited. 10 of 10.
5. No real company name appears anywhere in the repo, checked by a test over the tracker's output files.
6. A planted failure (one engine unreachable) is reported as unreachable, not as 0%.

## Decisions for Max
1. **Engines for the tracker.** Proposed: Perplexity (returns its citations), OpenAI with web search, and Gemini with Google Search grounding. Claude can be added later.
2. **Cost.** Each needs an API key and bills per call. 20 prompts, 3 engines, weekly is about 240 calls a month; expected to be a few dollars a month. Keys go in `.env` under names in `.env.example`.
3. **No new package.** The tracker uses Python's standard library for the HTTP calls, so nothing new is installed.
4. **Honest expectation.** A made-up company on a new site will rarely be named at first. The proof is the system working and measuring correctly, as with the other parts, not a ranking.
